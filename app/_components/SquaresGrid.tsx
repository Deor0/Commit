import { formatDay } from "@/lib/dates";
import { buildHistory } from "@/lib/history";
import { plural } from "@/lib/format";

const WEEKS = 26;

/** The Terminal look's 26-week squares grid: one column per week, kept days lit, missed days marked. */
export function SquaresGrid({
  counts,
  today,
  startDay,
  color,
}: {
  counts: ReadonlyMap<string, number>;
  today: string;
  startDay: string | null;
  color: string;
}) {
  const columns = buildHistory(counts, { today, weeks: WEEKS, startDay });
  const kept = columns.flat().filter((square) => square.state === "kept").length;
  const missed = columns.flat().filter((square) => square.state === "missed").length;
  return (
    <figure className="squares" style={{ "--tab": color } as React.CSSProperties}>
      <div className="squares-scroll">
        <div className="squares-grid" role="img" aria-label={`Last ${WEEKS} weeks: ${kept} days kept, ${missed} missed`}>
          {columns.map((column) => (
            <div className="squares-col" key={column[0].day}>
              {column.map((square) => (
                <span
                  key={square.day}
                  className={`sq sq-${square.state} sq-l${square.level}`}
                  title={
                    square.state === "future"
                      ? undefined
                      : `${formatDay(square.day)} · ${
                          square.count > 0 ? plural(square.count, "entry", "entries") : square.state === "missed" ? "missed" : "no entry"
                        }`
                  }
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="squares-legend">
        <span className="code">{WEEKS}w</span>
        <span>
          <i className="sq sq-kept sq-l1" /> kept
        </span>
        <span>
          <i className="sq sq-missed" /> missed
        </span>
        <span className="muted">
          {kept} kept · {missed} missed
        </span>
      </figcaption>
    </figure>
  );
}
