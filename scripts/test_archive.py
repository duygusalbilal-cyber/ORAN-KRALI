import unittest
import archive_odds as archive


class ArchiveTests(unittest.TestCase):
    def test_history(self):
        archive.L.MK["test"] = {"1": "oH"}
        self.addCleanup(archive.L.MK.pop, "test")
        prices = [{"createdAt": f"2026-01-01T{hour}:00:00Z", "price": price}
                  for hour, price in [(13, 4), (11, 3), (10, 2)]]
        prices.append({"price": 5})
        market = {"outcomes": {"1": {"players": {"0": prices}}}}
        data = {"bookmakers": {archive.L.BOOKMAKER: {"markets": {"test": market}}}}
        self.assertEqual(archive.open_close(data, "2026-01-01T12:00:00Z"), ({"oH": 2}, {"oH": 3}))
        self.assertEqual(archive.open_close(data, "2026-01-01T09:00:00Z"), ({}, {}))

    def test_names(self):
        self.assertTrue(archive.same_team("Istanbul Basaksehir", "Buyuksehyr"))
        self.assertFalse(archive.same_team("Paris Saint-Germain", "Paris FC"))
        self.assertFalse(archive.same_team("Sheffield Wednesday", "Sheffield United"))

    def test_catalog(self):
        def tour(tid, name):
            return dict(tournamentId=tid, categoryName="Belgium", tournamentName=name)
        tours = [tour(101, "Pro League"), tour(102, "Pro League Women")]
        self.assertEqual(archive.discover(tours), {"101": "B1"})
        self.assertEqual(archive.discover(tours + [tour(103, "First Division A")]), {})
