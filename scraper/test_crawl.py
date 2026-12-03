import unittest
from scraper.crawl import (
    normalize_monument_rank,
    parse_pcs_results_table,
    parse_pcs_startlist,
    slugify_rider,
)


class TestCrawler(unittest.TestCase):
    def test_monument_rank_cap_and_dnf(self):
        self.assertEqual(normalize_monument_rank(1), 1)
        self.assertEqual(normalize_monument_rank("12"), 12)
        self.assertEqual(normalize_monument_rank(39), 39)
        self.assertEqual(normalize_monument_rank(40), 40)
        self.assertEqual(normalize_monument_rank(115), 40)
        self.assertEqual(normalize_monument_rank("DNF"), 40)
        self.assertEqual(normalize_monument_rank("DNS"), 40)
        self.assertEqual(normalize_monument_rank("OTL"), 40)
        self.assertEqual(normalize_monument_rank(None), 40)

    def test_slugify_rider(self):
        self.assertEqual(slugify_rider("Tadej Pogačar"), "tadej-pogacar")
        self.assertEqual(slugify_rider("Mathieu van der Poel"), "mathieu-van-der-poel")

    def test_parse_pcs_results_table(self):
        html = """
        <table class="results">
          <tbody>
            <tr><td>1</td><td></td><td></td><td><a href="rider/mathieu-van-der-poel">Mathieu van der Poel</a></td></tr>
            <tr><td>45</td><td></td><td></td><td><a href="rider/jonathan-milan">Jonathan Milan</a></td></tr>
            <tr><td>DNF</td><td></td><td></td><td><a href="rider/olav-kooij">Olav Kooij</a></td></tr>
          </tbody>
        </table>
        """
        parsed = parse_pcs_results_table(html)
        self.assertEqual(parsed["results"]["mathieu-van-der-poel"], 1)
        self.assertEqual(parsed["results"]["jonathan-milan"], 45)
        self.assertEqual(parsed["results"]["olav-kooij"], "DNF")
        self.assertEqual(parsed["ordered"], ["mathieu-van-der-poel", "jonathan-milan"])

    def test_parse_pcs_startlist(self):
        html = """
        <div class="startlist_v4">
          <a href="rider/tadej-pogacar">Tadej Pogačar</a>
          <a href="rider/wout-van-aert">Wout van Aert</a>
        </div>
        """
        self.assertEqual(parse_pcs_startlist(html), ["tadej-pogacar", "wout-van-aert"])


if __name__ == "__main__":
    unittest.main()
