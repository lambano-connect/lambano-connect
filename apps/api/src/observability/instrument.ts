import { config } from "dotenv";
import { API_ENV_FILE_PATHS } from "../env.js";
import { initApiSentry } from "./sentry.js";

config({ path: [...API_ENV_FILE_PATHS] });
initApiSentry();
