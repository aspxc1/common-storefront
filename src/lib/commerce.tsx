import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createInitialState } from "../data/seed";
import { applyCommand } from "./engine";
import type { CommerceState, Command, BagLine } from "../types";
interface Context {
  state: CommerceState;
  run: (command: Command) => Promise<void>;
  notify: (text: string) => void;
}
const Commerce = createContext<Context | null>(null);
function load() {
  const s = createInitialState();
  try {
    const saved = JSON.parse(localStorage.getItem("common-ui-v2") || "null");
    if (saved) {
      s.saved = Array.isArray(saved.saved)
        ? saved.saved.filter(
            (id: unknown) =>
              typeof id === "string" && s.products.some((p) => p.id === id),
          )
        : [];
      s.bag = Array.isArray(saved.bag)
        ? saved.bag.filter(
            (l: BagLine) =>
              l &&
              typeof l.id === "string" &&
              Number.isInteger(l.qty) &&
              l.qty > 0 &&
              l.qty <= 9 &&
              s.products.some(
                (p) =>
                  p.id === l.productId &&
                  p.variants.some((v) => v.id === l.variantId),
              ),
          )
        : [];
    }
  } catch {
    /* storage is optional */
  }
  return s;
}
export function CommerceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(load);
  const current = useRef(state);
  const [notice, setNotice] = useState("");
  const notify = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((n) => (n === text ? "" : n)), 5000);
  };
  const run = async (c: Command) => {
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    const next = applyCommand(current.current, c);
    current.current = next;
    setState(next);
    try {
      localStorage.setItem(
        "common-ui-v2",
        JSON.stringify({ bag: next.bag, saved: next.saved }),
      );
    } catch {
      /* browsing works without storage */
    }
  };
  return (
    <Commerce.Provider value={{ state, run, notify }}>
      {children}
      <div className={`toast ${notice ? "visible" : ""}`} role="status">
        {notice}
      </div>
    </Commerce.Provider>
  );
}
export function useCommerce() {
  const c = useContext(Commerce);
  if (!c) throw new Error("CommerceProvider missing");
  return c;
}
