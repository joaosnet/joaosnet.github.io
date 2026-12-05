import json
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urlsplit

import pytest
from markupsafe import escape
from pypdf import PdfReader

import build_site as builder


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.elements = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, dict(attrs)))

    def find(self, tag, **attrs):
        return [a for t, a in self.elements if t == tag and all(a.get(k) == v for k, v in attrs.items())]


@pytest.fixture(scope="module")
def built():
    return builder.build()


def test_only_allowlisted_public_files_are_built(built):
    files = [str(p.relative_to(built)).replace("\\", "/") for p in built.rglob("*") if p.is_file()]
    assert len(list(built.rglob("*.html"))) == 28
    for path in files:
        assert not any(
            x in path
            for x in [
                ".env",
                ".git/",
                "graphify",
                "private-preview",
                "private-archive",
                "dmovel-fastapi",
                "collector.gs",
                "analytics-apps-script",
                "uv.lock",
                "tests/",
            ]
        )
    assert not (built / "assets/js/geo-counter.js").exists()


def test_every_local_link_and_asset_exists(built):
    for path in built.rglob("*.html"):
        page = Page(path.read_text(encoding="utf-8"))
        ids = {a["id"] for _, a in page.elements if "id" in a}
        for tag, attrs in page.elements:
            for key in ("href", "src"):
                value = attrs.get(key, "")
                url = urlsplit(value)
                if not value or url.scheme or url.netloc:
                    continue
                if not url.path:
                    if url.fragment:
                        assert url.fragment in ids, (path, value)
                    continue
                local = (built / url.path.lstrip("/")) if url.path.startswith("/") else path.parent / url.path
                if url.path.endswith("/"):
                    local = local / "index.html"
                assert local.exists(), (path, value)
                if url.fragment and local.suffix == ".html":
                    target = Page(local.read_text(encoding="utf-8"))
                    assert any(a.get("id") == url.fragment for _, a in target.elements), (path, value)


def test_bilingual_routes_metadata_and_names(built):
    for path in built.rglob("*.html"):
        text = path.read_text(encoding="utf-8")
        page = Page(text)
        if path.is_relative_to(built / "en"):
            expected_lang = "en"
        elif path.is_relative_to(built / "es"):
            expected_lang = "es"
        else:
            expected_lang = "pt-BR"
        assert page.find("html", lang=expected_lang)
        assert "João Silva Neto" in text
        assert not page.find("script", src="https://cdn.gtranslate.net/widgets/latest/lib.min.js")
        assert len(page.find("h1")) == 1
        if path.name == "404.html":
            assert len(page.find("link", rel="canonical")) == 0, f"{path} must not contain rel=canonical"
            assert len(page.find("link", rel="alternate")) == 0, f"{path} must not contain rel=alternate"
        else:
            canonicals = page.find("link", rel="canonical")
            assert len(canonicals) == 1, f"{path} must have exactly one rel=canonical"
            assert canonicals[0]["href"].startswith("https://joaosnet.github.io/")
            for alternate in page.find("link", rel="alternate"):
                if alternate.get("hreflang") in ("pt-BR", "en", "es", "x-default"):
                    dest = built / urlsplit(alternate["href"]).path.lstrip("/") / "index.html"
                    assert dest.exists()
    assert "Engenheiro da Computação" not in (built / "index.html").read_text(encoding="utf-8")


def test_strict_csp_and_no_inline_event_handlers(built):
    for path in built.rglob("*.html"):
        page = Page(path.read_text(encoding="utf-8"))
        csp = page.find("meta", **{"http-equiv": "Content-Security-Policy"})[0]["content"]
        assert "default-src 'none'" in csp
        directives = {part.strip().split()[0]: part.strip().split()[1:] for part in csp.split(";") if part.strip()}
        assert "unsafe-inline" not in directives.get("script-src", [])
        assert "unsafe-eval" not in directives.get("script-src", [])
        assert "base-uri 'none'" in csp
        for tag, attrs in page.elements:
            assert not any(k.startswith("on") or k == "style" for k in attrs)
            if tag == "script" and "src" in attrs:
                assert attrs["src"].startswith("/assets/")


def test_project_media_paints_posters_and_keeps_animations_on_demand(built):
    for home in ("index.html", "en/index.html", "es/index.html"):
        page = Page((built / home).read_text(encoding="utf-8"))
        images = [a for a in page.find("img") if a.get("class") in ("project-card-image", "stream-media-image")]
        posters = [a for a in images if a["src"].startswith("/assets/project-images/posters/")]
        assert len(posters) >= 8
        for attrs in images:
            assert attrs.get("loading") == "lazy"
            assert int(attrs["width"]) > 0 and int(attrs["height"]) > 0
            # An animated original never travels on first paint, only on request (data-anim).
            assert not urlsplit(attrs["src"]).path.endswith(".gif"), attrs["src"]
        for attrs in posters:
            poster = built / attrs["src"].lstrip("/")
            assert poster.suffix == ".webp" and poster.stat().st_size < 150_000, attrs["src"]
            if attrs.get("data-anim"):
                assert (built / urlsplit(attrs["data-anim"]).path.lstrip("/")).is_file(), attrs["data-anim"]
        assert any(a.get("data-anim") for a in posters)
        # The play control exists in the static HTML but only JavaScript reveals it.
        assert all("hidden" in a for a in page.find("button", **{"class": "media-play"}))


def test_story_is_told_in_the_three_languages(built):
    site = builder.read_json(builder.ROOT / "content/site.json")
    lengths = set()
    for lang, home in (("pt", "index.html"), ("en", "en/index.html"), ("es", "es/index.html")):
        story = site["profile"][lang]["story"]
        lengths.add(len(story))
        text = (built / home).read_text(encoding="utf-8")
        assert 'class="story-text"' in text
        for paragraph in story:
            assert str(escape(paragraph)) in text, (lang, paragraph[:40])
    assert lengths == {4}


def test_sitemap_covers_all_indexable_pages(built):
    tree = ET.parse(built / "sitemap.xml")
    locs = [node.text for node in tree.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
    assert len(locs) == len(set(locs)), "Sitemap must not contain duplicate URLs"
    assert all("404" not in loc for loc in locs)

    site = builder.read_json(builder.ROOT / "content/site.json")
    site_url = site["url"].rstrip("/")

    expected_urls = set()
    for path in built.rglob("*.html"):
        rel = path.relative_to(built).as_posix()
        if path.name == "404.html" or rel == "docs/index.html":
            continue
        text = path.read_text(encoding="utf-8")
        if 'name="robots" content="noindex' in text or 'content="noindex' in text:
            continue
        if rel == "index.html":
            expected_urls.add(f"{site_url}/")
        elif rel.endswith("/index.html"):
            expected_urls.add(f"{site_url}/{rel[:-len('index.html')]}")
        else:
            expected_urls.add(f"{site_url}/{rel}")

    assert set(locs) == expected_urls


def test_404_pages_exclude_canonical_and_alternate(built):
    not_found_pages = list(built.glob("**/404.html"))
    assert len(not_found_pages) >= 3, "Expected at least 3 404 pages (root, /en/, /es/)"
    for path in not_found_pages:
        page = Page(path.read_text(encoding="utf-8"))
        assert len(page.find("link", rel="canonical")) == 0, f"{path} must not contain rel=canonical"
        assert len(page.find("link", rel="alternate")) == 0, f"{path} must not contain rel=alternate"
        assert any(
            meta.get("name") == "robots" and "noindex" in meta.get("content", "")
            for meta in page.find("meta")
        ), f"{path} must have noindex in robots meta"


def test_commercial_positioning_and_services(built):
    home_pt = (built / "index.html").read_text(encoding="utf-8")
    home_en = (built / "en/index.html").read_text(encoding="utf-8")
    home_es = (built / "es/index.html").read_text(encoding="utf-8")

    # Positioning: no longer "estágio" in hero or contact intro
    assert "Procuro um estágio em software" not in home_pt
    assert "looking for a software internship" not in home_en.lower()
    assert "busco una pasantía" not in home_es.lower()

    # Positioning: hiring-first title, no freelance pricing on the home page
    assert "Engenheiro de Soluções de IA" in home_pt
    assert "AI Solutions Engineer" in home_en
    assert "Ingeniero de Soluciones de IA" in home_es

    # Pricing lives on its own page, linked from the footer
    rates_pt = (built / "services/index.html").read_text(encoding="utf-8")
    rates_en = (built / "en/services/index.html").read_text(encoding="utf-8")
    rates_es = (built / "es/services/index.html").read_text(encoding="utf-8")
    assert "R$ 120 / hora" in rates_pt
    assert "$25 USD / hour" in rates_en
    assert "$25 USD / hora" in rates_es
    assert "A partir de R$ 3.500" in rates_pt
    assert "Starting at $800 USD" in rates_en
    assert "A partir de $800 USD" in rates_es
    for home, base in ((home_pt, "/"), (home_en, "/en/"), (home_es, "/es/")):
        assert "pricing-card" not in home
        assert "R$ 120" not in home and "$25 USD" not in home and "$800 USD" not in home
        assert f'href="{base}services/"' in home

    # Progressive disclosure keeps every detail in the static HTML
    assert home_pt.count('data-reveal') >= 8
    assert 'class="disclosure service-details"' in home_pt
    assert 'class="timeline-entry disclosure"' in home_pt
    assert (built / "assets/js/animations/reveal.js").exists()

    # Cal.com scheduling link
    assert "https://cal.com/joao-neto-xqw0df/15min" in home_pt
    assert "https://cal.com/joao-neto-xqw0df/15min" in home_en
    assert "https://cal.com/joao-neto-xqw0df/15min" in home_es

    # Case studies outcomes
    dmovel_pt = (built / "projects/dmovel/index.html").read_text(encoding="utf-8")
    dmovel_es = (built / "es/projects/dmovel/index.html").read_text(encoding="utf-8")
    aethersense_pt = (built / "projects/aethersense/index.html").read_text(encoding="utf-8")
    varedura_pt = (built / "projects/varedura/index.html").read_text(encoding="utf-8")
    varedura_en = (built / "en/projects/varedura/index.html").read_text(encoding="utf-8")
    varedura_es = (built / "es/projects/varedura/index.html").read_text(encoding="utf-8")

    assert "10,0" in dmovel_pt
    assert "0,68 m" in aethersense_pt
    assert "100% Async" in varedura_pt
    assert "High-throughput asynchronous recon" in varedura_en
    assert "Motor asíncrono de alto rendimiento para escaneo de redes" in varedura_es

    # INPI Registration
    assert "BR512025004902-1" in home_pt
    assert "BR512025004902-1" in home_en
    assert "BR512025004902-1" in home_es
    assert "BR512025004902-1" in dmovel_pt
    assert "BR512025004902-1" in dmovel_es

    # Official Testimonial
    assert "Prof. Dr. Ronaldo de Freitas Zampolo" in home_pt
    assert "Prof. Dr. Ronaldo de Freitas Zampolo" in home_en
    assert "Prof. Dr. Ronaldo de Freitas Zampolo" in home_es
    assert "10,0" in home_pt


def test_inpi_certificate_pdf_is_valid(built):
    cert = built / "docs/inpi-dmovel-br512025004902-1.pdf"
    assert cert.exists()
    reader = PdfReader(cert)
    assert len(reader.pages) == 2
    full_text = "".join(p.extract_text() or "" for p in reader.pages)
    assert "BR512025004902-1" in full_text
    assert "DMovel" in full_text


@pytest.mark.parametrize(
    "name,phrase",
    [
        ("crv.pdf", "em andamento"),
        ("cv-joao-silva-neto-en.pdf", "in progress"),
        ("cv-joao-natividade-pt.pdf", "em andamento"),
        ("cv-joao-natividade-en.pdf", "in progress"),
        ("cv-joao-natividade-es.pdf", "en curso"),
    ],
)
def test_cv_is_one_page_selectable_and_factual(built, name, phrase):
    pdf = PdfReader(built / "docs" / name)
    assert len(pdf.pages) == 1
    text = pdf.pages[0].extract_text()
    assert "João Silva Neto" in text and phrase in text
    assert "AetherSense" in text and "DMóvel" in text
    assert "BR512025004902-1" in text


def test_metrics_have_no_transport_before_backend_validation(built):
    site = builder.read_json(builder.ROOT / "content/site.json")
    config = json.loads((built / "assets/analytics-config.json").read_text(encoding="utf-8"))
    if not site.get("analytics_validated"):
        assert config["endpoint"] == ""
    else:
        assert config["endpoint"].startswith("https://script.google.com/")
    assert "form-field" in config["trackIds"]
    assert not any(key in config for key in ("token", "secret", "ip"))


def test_build_cannot_delete_other_directories(tmp_path):
    marker = tmp_path / "keep"
    marker.write_text("keep")
    with pytest.raises(ValueError):
        builder.build(tmp_path)
    assert marker.read_text() == "keep"


def test_private_projects_require_review_and_cannot_export_sources(monkeypatch):
    projects = builder.read_json(builder.ROOT / "content/projects.json")
    projects[0]["visibility"] = "private"
    monkeypatch.setattr(builder, "read_json", lambda path: projects)
    with pytest.raises(ValueError):
        builder.load_projects()
    projects[0]["reviewed"] = True
    with pytest.raises(ValueError):
        builder.load_projects()
