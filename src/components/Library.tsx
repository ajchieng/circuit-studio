import { useState } from "react";
import { Search, X } from "lucide-react";
import { registry, type Kind, type SymbolStyle } from "../core/model";
import { native } from "../platform";
import { SymbolPreview } from "./Symbol";

const kinds = Object.keys(registry) as Kind[];
const groups = [
  "Passives",
  "Sources",
  "Semiconductors",
  "Switches & indicators",
  "Amplifiers",
  "ICs",
];

export function Library({
  placing,
  symbolStyle,
  onPick,
}: {
  placing: Kind | null;
  symbolStyle?: SymbolStyle;
  onPick: (kind: Kind) => void;
}) {
  const [search, setSearch] = useState("");
  const query = search.toLowerCase();
  const matches = (k: Kind) => registry[k].name.toLowerCase().includes(query);
  return (
    <aside className="library" aria-label="Component library">
      <div className="panel-heading">
        <h2>Components</h2>
        <span>{kinds.length}</span>
      </div>
      <div className="search-field">
        <Search size={15} />
        <input
          aria-label="Search components"
          value={search}
          placeholder="Find a component…"
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button aria-label="Clear search" onClick={() => setSearch("")}>
            <X size={13} />
          </button>
        )}
      </div>
      <div className="component-list">
        {groups.map((group) => {
          const inGroup = kinds.filter(
            (k) => registry[k].group === group && matches(k),
          );
          return inGroup.length ? (
            <section key={group}>
              <h3>{group}</h3>
              {inGroup.map((kind) => (
                <button
                  key={kind}
                  className={`component-option ${placing === kind ? "active" : ""}`}
                  aria-pressed={placing === kind}
                  onClick={() => onPick(kind)}
                >
                  <SymbolPreview kind={kind} style={symbolStyle} />
                  <span>{registry[kind].name}</span>
                </button>
              ))}
            </section>
          ) : null;
        })}
        {!kinds.some(matches) && (
          <p className="no-results">No components match “{search}”.</p>
        )}
      </div>
      <div className="library-foot">
        <span className="offline-dot" />{" "}
        {native ? "Works entirely offline" : "Nothing leaves your browser"}
      </div>
    </aside>
  );
}
