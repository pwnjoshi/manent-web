import { meeting, sample, uid } from "./logic";
export const people = [
  "meera",
  "asha",
  "kabir",
  "tara",
  "arjun",
  "riya",
  "amit",
  "maya",
  "dev",
  "ira",
  "neha",
  "omkar",
].map((n) => n + "@example.org");
export function demoMeetings() {
  const ms = sample();
  const year = [
    [
      "2026-07-22",
      "Monsoon showcase",
      "Reserve the indoor stage",
      "dance floor",
      18000,
      "Check the stage dimensions",
    ],
    [
      "2026-07-03",
      "Incoming committee handover",
      "Transfer the venue register",
      "leadership retreat",
      14000,
      "Collect handover signatures",
    ],
    [
      "2026-06-14",
      "Graduation night",
      "Add a quiet seating section",
      "sound equipment",
      22000,
      "Confirm the seating plan",
    ],
    [
      "2026-06-01",
      "Accessible events",
      "Offer captions at every panel",
      "captioning",
      12000,
      "Book captioners",
    ],
    [
      "2026-05-12",
      "Intercollege exchange",
      "Invite three visiting clubs",
      "travel bursaries",
      28000,
      "Contact partner clubs",
    ],
    [
      "2026-04-28",
      "Exhibition review",
      "Extend the gallery opening hours",
      "exhibition panels",
      15000,
      "Collect artist feedback",
    ],
    [
      "2026-04-02",
      "Spring workshop",
      "Add a second ceramics session",
      "art supplies",
      8000,
      "Check the materials list",
    ],
    [
      "2026-03-14",
      "Drama week",
      "Keep the final show free",
      "stage props",
      11500,
      "Update the programme",
    ],
    [
      "2026-02-20",
      "Festival retrospective",
      "Reuse banners next year",
      "equipment storage",
      6500,
      "Archive the banner inventory",
    ],
    [
      "2026-01-12",
      "Welcome week",
      "Open membership to first years",
      "welcome kits",
      9000,
      "Print orientation maps",
    ],
  ];
  year.forEach(([date, title, item, category, amount, action], i) => {
    const sum = amount.toLocaleString("en-IN"),
      proposal = (amount + 3000).toLocaleString("en-IN");
    const d = [
      "We decided to " + item.toLowerCase() + ".",
      "The committee approved ₹" + sum + " for " + category + ".",
      "We agreed to publish the " + category + " receipts.",
      "We approved the " + title.toLowerCase() + " report.",
    ];
    const t = [
      "[00:00] Kabir: I propose ₹" + proposal + " for " + category + ".",
      "[00:07] Meera: " + d[0],
      "[00:14] Meera: " + d[1],
      "[00:22] Asha: " + d[2],
      "[00:30] Meera: " + d[3],
      "[00:40] Tara: I will " + action.toLowerCase() + ".",
    ].join("\n");
    const stage =
      i === 0 ? "Review" : [2, 4, 6].includes(i) ? "Draft" : "Published";
    const draft =
      stage === "Published"
        ? d.join("\n")
        : d.slice(0, 3).join("\n").replace(sum, proposal);
    const m = meeting(title, t, draft, date);
    Object.assign(m, {
      stage,
      consent: true,
      author: people[1],
      participants: people.slice(0, 6),
      agenda: item + "\n" + category,
      files: [
        { name: title + " · planning notes", text: item + ". " + action + "." },
      ],
    });
    if (stage === "Published") m.versions.push({ date, by: people[0], draft });
    ms.push(m);
  });
  const published = ms.filter((m) => m.stage === "Published");
  const actions = [
    "Confirm the booking",
    "Share the receipt",
    "Update the handover",
  ];
  published.forEach((m, i) => {
    m.consent = true;
    m.tasks = actions.map((x, j) => ({
      id: uid(),
      title: x + " · " + m.title,
      owner: people[1 + ((i + j) % 11)],
      priority: j === 0 ? "High" : "Normal",
      due: i < 2 ? "2026-12-" + (17 + j) : m.date,
      done: i > 2 || j === 1,
    }));
  });
  return ms;
}
