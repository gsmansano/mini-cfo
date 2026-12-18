import json
import pathlib
import unittest

from seed_categories import PlanError, normalize, parse_plan

STARTER = pathlib.Path(__file__).parent / "categories" / "starter.json"


def plan(*groups):
    return {"groups": list(groups)}


def outflow(name="Despesas", categories=("Aluguel",), expense_type="fixed"):
    group = {"name": name, "direction": "outflow", "categories": list(categories)}
    if expense_type is not None:
        group["expense_type"] = expense_type
    return group


def inflow(name="Faturamento", categories=("Vendas",)):
    return {"name": name, "direction": "inflow", "categories": list(categories)}


class ParsePlanTest(unittest.TestCase):
    def test_starter_file_is_valid(self):
        groups = parse_plan(json.loads(STARTER.read_text(encoding="utf-8")))
        self.assertTrue(any(g["direction"] == "inflow" for g in groups))
        self.assertTrue(any(g["direction"] == "outflow" for g in groups))

    def test_group_type_applies_and_a_category_can_override_it(self):
        groups = parse_plan(plan(outflow(categories=["Aluguel", {"name": "Reforma", "expense_type": "exceptional"}])))
        self.assertEqual([c["expense_type"] for c in groups[0]["categories"]], ["fixed", "exceptional"])

    def test_inflow_categories_have_no_type(self):
        groups = parse_plan(plan(inflow()))
        self.assertIsNone(groups[0]["categories"][0]["expense_type"])

    def test_names_are_trimmed_and_spaces_collapsed(self):
        groups = parse_plan(plan(inflow(name="  Receita   extra ", categories=[" Vendas  online "])))
        self.assertEqual(groups[0]["name"], "Receita extra")
        self.assertEqual(groups[0]["categories"][0]["name"], "Vendas online")

    def test_rejects_bad_input(self):
        cases = {
            "not an object": [],
            "unknown top key": {"groups": [], "extra": 1},
            "bad direction": plan({"name": "X", "direction": "both", "categories": ["A"]}),
            "outflow without type": plan(outflow(expense_type=None)),
            "unknown type": plan(outflow(expense_type="monthly")),
            "inflow with type": plan(inflow(categories=[{"name": "Vendas", "expense_type": "fixed"}])),
            "empty group": plan(inflow(categories=[])),
            "empty name": plan(inflow(categories=["  "])),
            "long name": plan(inflow(categories=["x" * 61])),
            "unknown group key": plan({**inflow(), "color": "red"}),
            "unknown category key": plan(inflow(categories=[{"name": "Vendas", "id": "1"}])),
            "duplicate group": plan(inflow(), inflow(name="faturamento", categories=["Outros"])),
            "duplicate category across groups": plan(inflow(), inflow(name="Outras", categories=["VENDAS"])),
        }
        for label, document in cases.items():
            with self.subTest(label), self.assertRaises(PlanError):
                parse_plan(document)

    def test_same_name_allowed_in_each_direction(self):
        groups = parse_plan(plan(inflow(name="Outros", categories=["Outros"]), outflow(name="Outros", categories=["Outros"])))
        self.assertEqual(len(groups), 2)


class NormalizeTest(unittest.TestCase):
    def test_matches_the_database_rule(self):
        self.assertEqual(normalize("  Salários   e  Encargos "), "salarios e encargos")
        self.assertEqual(normalize("ÁGUA"), normalize("agua"))


if __name__ == "__main__":
    unittest.main()
