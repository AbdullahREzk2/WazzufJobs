"""Fail unless every test in the given TRX files was executed and passed (no skipped / not-executed tests).

Usage: python3 check-trx.py <file.trx> [...]
Used by the CI backend job (#2) so that SQL-backed tests can never be silently skipped.
"""
import sys
import xml.etree.ElementTree as ET

NS = {"t": "http://microsoft.com/schemas/VisualStudio/TeamTest/2010"}


def main(paths: list[str]) -> int:
    if not paths:
        print("::error::no TRX file found")
        return 1
    ok = True
    for path in paths:
        root = ET.parse(path).getroot()
        counters = root.find("t:ResultSummary/t:Counters", NS)
        if counters is None:
            print(f"::error::{path}: no ResultSummary/Counters")
            return 1
        c = {k: int(v) for k, v in counters.attrib.items()}
        print(f"{path}: " + " ".join(f"{k}={c[k]}" for k in ("total", "executed", "passed", "failed", "notExecuted")))
        outcomes: dict[str, list[str]] = {}
        for r in root.iterfind("t:Results/t:UnitTestResult", NS):
            outcomes.setdefault(r.get("outcome", "?"), []).append(r.get("testName", "?"))
        not_passed = {o: names for o, names in outcomes.items() if o != "Passed"}
        for outcome, names in not_passed.items():
            for name in names:
                print(f"::error::{outcome}: {name}")
        if c["total"] == 0 or c["executed"] != c["total"] or c["passed"] != c["total"] or c["notExecuted"] != 0 or not_passed:
            ok = False
    if not ok:
        print("::error::every test must run and pass: skipped or not-executed tests fail the build")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
