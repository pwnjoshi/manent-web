import { verify, example, script } from "./logic.js";
const council =
  "[02:02:31] Speaker 1: The vote passes seven to zero. Let the minutes reflect that the council has given unanimous consent.";
const checks = [
  [
    "Clayton transcript",
    "vote count",
    council,
    "The consent vote passed 6-1.",
    "Contradicted",
  ],
  [
    "Clayton transcript",
    "adoption scope",
    council,
    "The adoption vote passed 7-0.",
    "Insufficient evidence",
  ],
  [
    "Clayton transcript",
    "exact statement",
    council,
    council.split(": ")[1],
    "Supported",
  ],
  ["Festival", "amount", script, example, "Contradicted"],
  [
    "Festival",
    "deadline",
    script,
    "Asha will contact the print vendor by Monday.",
    "Contradicted",
  ],
  [
    "Festival",
    "assignment",
    script,
    "Asha will contact the print vendor by Friday.",
    "Supported",
  ],
  [
    "Festival",
    "proposal",
    script.split("\n")[0],
    example,
    "Insufficient evidence",
  ],
  [
    "Synthetic",
    "reversal",
    "We approved ₹25,000 for marketing.\nThe amended marketing decision approved ₹18,000.",
    "We approved ₹25,000 for marketing.",
    "Superseded",
  ],
  [
    "Synthetic",
    "incomplete",
    "We approved the venue.\nWe approved the caterer.",
    "We approved the venue.",
    "Missing from draft",
  ],
  [
    "Whisper sample",
    "spoken amount",
    "[00:15] The committee approved 18,000 rupees for Festival Marketing.",
    example,
    "Contradicted",
  ],
];
const rows = checks.map(([source, check, t, d, expected]) => {
  const a = verify(t, d),
    actual = (check === "incomplete" ? a.at(-1) : a[0])?.status;
  return { source, check, expected, actual, pass: actual === expected };
});
console.table(rows);
if (rows.some((x) => !x.pass)) process.exitCode = 1;
