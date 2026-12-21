import React, { useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
export default function Month({ ms, open }) {
  const [date, set] = useState(
    new Date((ms[0]?.date || new Date().toISOString().slice(0, 10)) + "T12:00"),
  );
  const y = date.getFullYear(),
    m = date.getMonth();
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const count = new Date(y, m + 1, 0).getDate();
  const items = ms.flatMap((x) => [
    { text: x.title, date: x.date, m: x },
    ...x.tasks
      .filter((t) => !t.done)
      .map((t) => ({ text: t.title, date: t.due, m: x, task: true })),
  ]);
  const move = (d) => set(new Date(y, m + d, 1));
  return (
    <div className="month">
      <div className="row between">
        <h3 aria-live="polite">
          {date.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        </h3>
        <div className="row">
          <button aria-label="Previous month" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <button onClick={() => set(new Date())}>Today</button>
          <button aria-label="Next month" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="monthAgenda">
        {items
          .filter((x) =>
            x.date?.startsWith(y + "-" + String(m + 1).padStart(2, "0") + "-"),
          )
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((x, i) => (
            <button
              key={i}
              onClick={() => open(x.m, x.task ? "Tasks" : "Minutes")}
            >
              <b>{x.date.slice(-2)}</b>
              <span>
                {x.task ? "Due · " : ""}
                {x.text}
              </span>
            </button>
          ))}
      </div>
      <div className="days">
        {"Mon Tue Wed Thu Fri Sat Sun".split(" ").map((day) => (
          <strong key={day}>{day}</strong>
        ))}
        {Array.from({ length: offset + count }, (_, i) => {
          const day = i - offset + 1,
            iso = new Date(y, m, day).toLocaleDateString("sv-SE");
          return (
            <div
              key={i}
              className={
                iso === new Date().toLocaleDateString("sv-SE") ? "today" : ""
              }
            >
              {day > 0 && (
                <>
                  <span>{day}</span>
                  {items
                    .filter((x) => x.date === iso)
                    .map((x, k) => (
                      <button
                        key={k}
                        className={x.task ? "due" : ""}
                        title={x.text}
                        aria-label={
                          iso +
                          (x.task ? " · Due · " : " · Meeting · ") +
                          x.text
                        }
                        onClick={() => open(x.m, x.task ? "Tasks" : "Minutes")}
                      >
                        {x.text}
                      </button>
                    ))}
                </>
              )}
            </div>
          );
        })}
      </div>
      <small>
        Meetings and unfinished deadlines · Select an item to open the record.
      </small>
    </div>
  );
}
