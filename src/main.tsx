import { createRoot } from "react-dom/client";
import "./styles.css";
import "./interface.css";
import App from "./App";
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
