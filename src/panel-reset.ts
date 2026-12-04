import "dotenv/config";
import { resetPanelLogin } from "./db/panel.js";
import { prepareDb } from "./db/startup.js";

prepareDb();
resetPanelLogin();

console.log("Panel login reset to admin / admin. Everyone was signed out.");
