import asyncio
import json
import tempfile
from pathlib import Path

import pytest

from apps.api.src.ingestion.base import RawPaper, SearchFilters
from apps.api.src.ingestion.arxiv_provider import ArxivProvider
from apps.api.src.ingestion.openalex_provider import OpenAlexProvider
from apps.api.src.ingestion.semantic_scholar_provider import SemanticScholarProvider
from apps.api.src.ingestion.pubmed_provider import PubMedProvider, parse_pmid
from apps.api.src.ingestion.harvester import EndlessPaperHarvester
from apps.api.src.graph.embedded_engine import EmbeddedGraphEngine


def paper(**kw):
    base = dict(title="A paper", authors=["Geoffrey E. Hinton"], year=2015, abstract="", citation_count=500)
    base.update(kw)
    return RawPaper(**base)


def test_filters_normalise_and_describe():
    f = SearchFilters(year_from=2020, year_to=2010, author="  ", subject=" Neuroscience ")
    assert (f.year_from, f.year_to) == (2010, 2020)   # swapped into order
    assert f.author is None and f.subject == "Neuroscience"
    assert f.is_active() and "2010–2020" in f.describe()
    assert not SearchFilters().is_active()


def test_accepts_applies_every_filter():
    f = SearchFilters(year_from=2010, year_to=2020, min_citations=100, author="hinton", open_access=True, work_type="article")
    assert f.accepts(paper(metadata={"is_oa": True, "work_type": "article"}))
    assert not f.accepts(paper(year=2005))
    assert not f.accepts(paper(year=None))
    assert not f.accepts(paper(citation_count=10))
    assert not f.accepts(paper(authors=["Yann LeCun"]))
    assert not f.accepts(paper(metadata={"is_oa": False}))
    assert not f.accepts(paper(metadata={"work_type": "review"}))
    # Unknown counts (arXiv, PubMed) are not mistaken for zero citations
    assert f.accepts(paper(citation_count=0, citation_count_known=False))


def test_author_match_ignores_accents_and_case():
    assert SearchFilters(author="Schmidhuber").accepts(paper(authors=["Jürgen Schmidhüber"]))


def test_openalex_params():
    f = SearchFilters(year_from=2015, min_citations=50, open_access=True, author="Hinton", work_type="review")
    params = asyncio.run(OpenAlexProvider().build_params("attention", 10, f))
    clauses = params["filter"].split(",")
    assert "publication_year:2015-" in clauses
    assert "cited_by_count:>49" in clauses
    assert "is_oa:true" in clauses
    assert "raw_author_name.search:Hinton" in clauses
    assert "type:review" in clauses
    assert "filter" not in asyncio.run(OpenAlexProvider().build_params("attention", 10, None))


def test_openalex_subject_uses_resolved_id_or_falls_back_to_text():
    p = OpenAlexProvider()
    p._subject_cache = {"neuroscience": ("primary_topic.field.id:28", "Neuroscience"), "zzz": None}
    params = asyncio.run(p.build_params("memory", 5, SearchFilters(subject="Neuroscience")))
    assert params["filter"] == "primary_topic.field.id:28" and params["search"] == "memory"
    params = asyncio.run(p.build_params("memory", 5, SearchFilters(subject="zzz")))
    assert "filter" not in params and params["search"] == "memory zzz"


def test_arxiv_query_and_limits():
    q = ArxivProvider.build_query("predictive coding", SearchFilters(author="Karl Friston", subject="q-bio.NC", year_from=2018))
    assert "all:predictive AND all:coding" in q
    assert "au:Friston" in q and "cat:q-bio.NC" in q
    assert "submittedDate:[201801010000 TO 210012312359]" in q
    # A plain-language subject becomes search words, not a bogus category
    assert "all:neuroscience" in ArxivProvider.build_query("memory", SearchFilters(subject="neuroscience"))
    assert ArxivProvider().cannot_honor(SearchFilters(min_citations=10))
    assert ArxivProvider().cannot_honor(SearchFilters(work_type="review"))
    assert ArxivProvider().cannot_honor(SearchFilters(work_type="preprint")) is None


def test_semantic_scholar_params():
    p = SemanticScholarProvider.build_params("coding", 10, SearchFilters(year_to=2020, min_citations=5, open_access=True, subject="biology", work_type="review"))
    assert p["year"] == "-2020" and p["minCitationCount"] == 5 and "openAccessPdf" in p
    assert p["fieldsOfStudy"] == "Biology" and p["publicationTypes"] == "Review"
    assert SemanticScholarProvider.build_params("coding", 10, SearchFilters(subject="Astrobiology"))["query"] == "coding Astrobiology"


def test_pubmed_term():
    t = PubMedProvider.build_term("predictive coding", SearchFilters(author="Friston K", subject="Neurosciences", work_type="review", open_access=True))
    assert t == "(predictive coding) AND Friston K[au] AND (Neurosciences[mh] OR Neurosciences[tiab]) AND review[pt] AND free full text[sb]"
    assert PubMedProvider().cannot_honor(SearchFilters(min_citations=1))


def test_parse_pmid():
    assert parse_pmid("PMID: 38528782") == "38528782"
    assert parse_pmid("https://pubmed.ncbi.nlm.nih.gov/38528782/") == "38528782"
    assert parse_pmid("38528782") == "38528782"
    assert parse_pmid("predictive coding") is None


PUBMED_XML = """<?xml version="1.0"?>
<PubmedArticleSet><PubmedArticle>
 <MedlineCitation><PMID>123</PMID><Article>
  <Journal><JournalIssue><PubDate><MedlineDate>2019 Jan-Feb</MedlineDate></PubDate></JournalIssue><Title>Neuron</Title></Journal>
  <ArticleTitle>The <i>free-energy</i> principle.</ArticleTitle>
  <Abstract><AbstractText Label="BACKGROUND">Brains predict.</AbstractText><AbstractText Label="RESULTS">They minimise surprise.</AbstractText></Abstract>
  <AuthorList><Author><LastName>Friston</LastName><ForeName>Karl</ForeName></Author><Author><CollectiveName>Brain Consortium</CollectiveName></Author></AuthorList>
  <PublicationTypeList><PublicationType>Journal Article</PublicationType><PublicationType>Review</PublicationType></PublicationTypeList>
 </Article>
 <MeshHeadingList><MeshHeading><DescriptorName MajorTopicYN="N">Humans</DescriptorName></MeshHeading><MeshHeading><DescriptorName MajorTopicYN="Y">Brain</DescriptorName></MeshHeading></MeshHeadingList>
 </MedlineCitation>
 <PubmedData><ArticleIdList><ArticleId IdType="doi">10.1/xyz</ArticleId><ArticleId IdType="pmc">PMC9</ArticleId></ArticleIdList></PubmedData>
</PubmedArticle></PubmedArticleSet>"""


def test_pubmed_record_parsing():
    [p] = PubMedProvider.parse_records(PUBMED_XML)
    assert p.title == "The free-energy principle"
    assert p.year == 2019 and p.venue_or_journal == "Neuron" and p.doi == "10.1/xyz"
    assert p.authors == ["Karl Friston", "Brain Consortium"]
    assert p.abstract == "Background: Brains predict. Results: They minimise surprise."
    assert p.metadata["concepts"][0] == "Brain"          # major MeSH topic first
    assert p.metadata["work_type"] == "review" and p.metadata["is_oa"] is True
    assert p.citation_count_known is False
    assert p.url == "https://pubmed.ncbi.nlm.nih.gov/123/"


def test_background_topics_are_saved_and_validated():
    engine = EmbeddedGraphEngine(storage_path=Path(tempfile.mkdtemp()) / "g.json")
    h = EndlessPaperHarvester(engine)
    h.topics_path = Path(tempfile.mkdtemp()) / "topics.json"
    saved = h.set_topics([{"topic": " CRISPR gene editing ", "domain": "Biology"},
                          {"topic": "crispr gene editing", "domain": "biology"},   # duplicate
                          {"topic": "", "domain": "x"}])                            # empty
    assert saved == [{"topic": "CRISPR gene editing", "domain": "Biology"}]
    assert json.loads(h.topics_path.read_text(encoding="utf-8")) == saved
    assert h._load_topics() == saved
    with pytest.raises(ValueError):
        h.set_topics([{"topic": " ", "domain": "x"}])


class _FakeProvider:
    def __init__(self, name, papers, refuse=None):
        self.name, self._papers, self._refuse, self.calls = name, papers, refuse, 0

    def cannot_honor(self, filters):
        return self._refuse

    async def search(self, query, limit=10, filters=None):
        self.calls += 1
        return self._papers[:limit]


def test_fetch_topic_filters_dedupes_and_reports_skips():
    engine = EmbeddedGraphEngine(storage_path=Path(tempfile.mkdtemp()) / "g.json")
    h = EndlessPaperHarvester(engine)
    h.openalex = _FakeProvider("OpenAlex", [paper(title="Old", year=1990), paper(title="New A", year=2021)])
    h.arxiv = _FakeProvider("arXiv", [], refuse="arXiv publishes no citation counts")
    h.s2 = _FakeProvider("Semantic Scholar", [paper(title="new a", year=2022), paper(title="New B", year=2023)])
    h.pubmed = _FakeProvider("PubMed", [paper(title="New C", year=2024)])
    papers, notes = asyncio.run(h._fetch_topic("x", 3, "all", SearchFilters(year_from=2020, min_citations=1)))
    assert [p.title for p in papers] == ["New A", "New B", "New C"]       # "Old" filtered, "new a" de-duplicated
    assert h.arxiv.calls == 0
    assert any("Skipped arXiv" in n for n in notes) and any("did not meet the filters" in n for n in notes)
