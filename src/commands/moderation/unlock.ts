import { endLockdown } from "../../services/lockdown.js";
import { lockCommand } from "../../utils/moderation.js";

export default lockCommand(false, endLockdown);
