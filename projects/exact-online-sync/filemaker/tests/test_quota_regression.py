"""Offline regression checks for the importable Exact quota scripts.

This evaluates only the small, side-effect-free expression subset used by the
quota-code decisions and JSON projections. It does not emulate FileMaker.
Run: python3 projects/exact-online-sync/filemaker/tests/test_quota_regression.py
"""
import copy
import json
from pathlib import Path
import re
import unittest
import xml.etree.ElementTree as ET

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts" / "new-and-updated"
TOKEN = re.compile(r'\s+|//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\])*"|[\w$~.]+|\S', re.S)


def tokens(expression):
    return [t for t in TOKEN.findall(expression)
            if not t.isspace() and not t.startswith(("//", "/*"))]


def arguments(items, opening):
    """Split one call at its top-level semicolons, respecting strings/blocks."""
    stack = ["("]
    result, current = [], []
    for i in range(opening + 1, len(items)):
        token = items[i]
        if token in ("(", "["):
            stack.append(token)
        elif token in (")", "]"):
            if not stack or stack.pop() != {")": "(", "]": "["}[token]:
                raise ValueError("Unbalanced expression")
            if not stack:
                return result + [current], i
        if token == ";" and len(stack) == 1:
            result.append(current)
            current = []
        else:
            current.append(token)
    raise ValueError("Unclosed function")


def calls(expression, name):
    items = tokens(expression)
    return [arguments(items, i + 1)[0] for i, t in enumerate(items[:-1])
            if t == name and items[i + 1] == "("]


def evaluate(items, values):
    """Evaluate the actual XML expressions used in the regression cases below."""
    position = 0

    def atom():
        nonlocal position
        token = items[position]
        position += 1
        if position < len(items) and items[position] == "(":
            args, end = arguments(items, position)
            position = end + 1
            args = [evaluate(arg, values) for arg in args]
            if token == "If":
                return args[1] if args[0] else args[2]
            if token == "Exact":
                return str(args[0]) == str(args[1])
            if token == "JSONGetElement":
                value = args[0]
                for key in args[1].split("."):
                    value = value.get(key, "") if isinstance(value, dict) else ""
                return value
            if token == "JSONDeleteElement":
                if len(args) != 2:
                    raise ValueError("JSONDeleteElement requires two arguments")
                value = copy.deepcopy(args[0])
                value.pop(args[1], None)
                return value
            raise ValueError(f"Unsupported test expression: {token}")
        if token.startswith('"'):
            return json.loads(token)
        if token.isdigit():
            return int(token)
        return values[token]

    def equality():
        nonlocal position
        value = atom()
        if position < len(items) and items[position] == "=":
            position += 1
            value = value == atom()
        return value

    def conjunction():
        nonlocal position
        value = equality()
        while position < len(items) and items[position] == "and":
            position += 1
            right = equality()
            value = bool(value and right)
        return value

    value = conjunction()
    while position < len(items) and items[position] == "or":
        position += 1
        right = conjunction()
        value = bool(value or right)
    if position != len(items):
        raise ValueError(f"Unconsumed tokens: {items[position:]}")
    return value


def steps(name):
    return [s for s in ET.parse(SCRIPTS / f"{name}.xml").getroot()
            if s.get("enable") == "True"]


class QuotaRegression(unittest.TestCase):
    def test_function_argument_counts_in_importable_xml(self):
        fixed = {"JSONDeleteElement": 2, "JSONGetElement": 2,
                 "JSONGetElementType": 2, "JSONListKeys": 2,
                 "GetAsTimestamp": 1, "Timestamp": 2, "Date": 3, "Time": 3,
                 "Year": 1, "Month": 1, "Day": 1, "Hour": 1, "Minute": 1,
                 "Seconds": 1, "Right": 2, "Int": 1, "Mod": 2, "While": 4,
                 "Error.Safe": 6}
        for name in ("Exact.API.Request", "Exact.Account.Sync", "Exact.Account.SyncPending"):
            for step in steps(name):
                for calculation in step.findall(".//Calculation"):
                    for function, expected in fixed.items():
                        for args in calls(calculation.text or "", function):
                            with self.subTest(script=name, function=function):
                                self.assertEqual(len(args), expected)
        # Prove this check catches the exact expressions missed by FMLint.
        for old in ('JSONDeleteElement ( $responseHeaders ; "reason" ; "wwwAuthenticate" )',
                    'JSONDeleteElement ( ~limits ; "responseHeaders" ; "observedAtUnixMs" ; "lastHttpStatus" )'):
            self.assertNotEqual(len(calls(old, "JSONDeleteElement")[0]), 2)

    def test_nested_json_projections_retain_only_requested_diagnostics(self):
        expressions = [c.text for s in steps("Exact.API.Request")
                       for c in s.findall(".//Calculation")]
        projections = [args for expr in expressions for args in calls(expr, "JSONDeleteElement")]
        headers = {"reason": "private", "wwwAuthenticate": "private",
                   "rateLimitRemaining": "0", "rateLimitReset": "1797064307560",
                   "retryAfter": "60"}
        args = next(a for a in projections if '"wwwAuthenticate"' in a[1])
        actual = evaluate(["JSONDeleteElement", "("] + args[0] + [";"] + args[1] + [")"],
                          {"$responseHeaders": headers})
        self.assertEqual(actual, {k: v for k, v in headers.items()
                                  if k not in ("reason", "wwwAuthenticate")})
        self.assertIn("reason", headers)
        limits = {"dailyRemaining": "100", "minuteRemaining": "0", "blockedUntil": 123,
                  "operatorPause": False, "responseHeaders": headers,
                  "observedAtUnixMs": 99, "lastHttpStatus": 429}
        args = next(a for a in projections if '"lastHttpStatus"' in a[1])
        actual = evaluate(["JSONDeleteElement", "("] + args[0] + [";"] + args[1] + [")"],
                          {"~limits": limits})
        self.assertEqual(actual, {k: v for k, v in limits.items()
                                  if k not in ("responseHeaders", "observedAtUnixMs", "lastHttpStatus")})

    def test_quota_code_survives_empty_context_at_all_three_api_calls(self):
        decisions = [args[0] for s in steps("Exact.Account.Sync")
                     for c in s.findall(".//Calculation")
                     for args in calls(c.text or "", "Error.Safe")
                     if '"API.QUOTA_EXHAUSTED"' in args[0]]
        self.assertEqual(len(decisions), 3)
        for decision in decisions:
            for child, expected in (("QUOTA_EXHAUSTED", "API.QUOTA_EXHAUSTED"),
                                    ("HTTP_UNCERTAIN", "API.REQUEST_FAILED"),
                                    ("AUTH.TOKEN_FAILED", "API.REQUEST_FAILED")):
                self.assertEqual(evaluate(decision, {"Response.GetErrorCode": child}), expected)

    def test_batch_quota_exit_does_not_need_context_or_global(self):
        batch = [s for s in steps("Exact.Account.SyncPending")
                 if s.get("name") != "# (comment)"]
        index = next(i for i, s in enumerate(batch) if s.get("name") == "If"
                     and '"API.QUOTA_EXHAUSTED"' in s.findtext("Calculation", ""))
        condition = tokens(batch[index].findtext("Calculation"))
        cases = [("API.QUOTA_EXHAUSTED", {}, True), ("QUOTA_EXHAUSTED", {}, True),
                 ("API.REQUEST_FAILED", {"childErrorCode": "QUOTA_EXHAUSTED"}, True),
                 ("API.REQUEST_FAILED", {"httpStatus": 429}, True),
                 ("API.REQUEST_FAILED", {}, False),
                 ("API.REQUEST_FAILED", {"httpStatus": 500}, False)]
        for code, context, expected in cases:
            with self.subTest(code=code, context=context):
                self.assertEqual(evaluate(condition, {"Response.GetErrorCode": code,
                                 "Response.GetError": {"code": code, "context": context}}), expected)
        self.assertEqual(batch[index - 1].findtext("Name"), "$failed")
        self.assertEqual(batch[index + 1].findtext("Name"), "$outcome")
        self.assertEqual(batch[index + 1].findtext("Value/Calculation"), '"limited"')
        self.assertEqual(batch[index + 2].get("name"), "Exit Loop If")
        self.assertEqual(batch[index + 2].findtext("Calculation"), "True")
        self.assertGreater(next(i for i, s in enumerate(batch) if i > index
                               and s.get("name") == "Go to Record/Request/Page"), index + 2)

    def test_modified_calculations_agree_between_hr_and_xml(self):
        for name in ("Exact.API.Request", "Exact.Account.Sync", "Exact.Account.SyncPending"):
            hr = (SCRIPTS / f"{name}.txt").read_text()
            for step in steps(name):
                for calculation in step.findall(".//Calculation"):
                    self.assertIn(calculation.text or "", hr, name)


if __name__ == "__main__":
    unittest.main()
