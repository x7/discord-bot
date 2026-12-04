import { logger } from "../utils/logger.js";
import { migrateDb } from "./index.js";
import { panelUserCount, resetPanelLogin } from "./panel.js";

function ensurePanelLogin() {
    if(panelUserCount() > 0) {
        return;
    }

    resetPanelLogin();
    logger.info("Panel login created: admin / admin. Change the password after signing in.");
}

export function prepareDb() {
    migrateDb();
    ensurePanelLogin();
}
