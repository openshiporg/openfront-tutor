import { createAuth } from "@keystone-6/auth";
import { config } from "@keystone-6/core";
import "dotenv/config";
import { models } from "./models";
import { statelessSessions } from "@keystone-6/core/session";
import { extendGraphqlSchema } from "./mutations";
import { RESET_TOKEN_MINUTES, sendPasswordResetEmail } from "./lib/mail";
import { withMcpBearerSessions } from "./mcp-oauth/session";
import { ROLE_SESSION_FIELDS, TUTOR_ROLE } from "./access";
import { fileStorage } from "./lib/storage";

const databaseURL = process.env.DATABASE_URL || "file:./keystone.db";

// Login cookies and MCP tokens are signed with SESSION_SECRET. A public fallback would let anyone forge an admin
// cookie, so production refuses to start without a real secret.
const production = process.env.NODE_ENV === "production";
const sessionSecret = process.env.SESSION_SECRET || (production ? "" : "development-only-session-secret-change-me-now");
if (production && sessionSecret.length < 32) throw new Error("SESSION_SECRET of at least 32 characters is required in production.");

const sessionConfig = {
  maxAge: 60 * 60 * 24 * 360,
  secret: sessionSecret,
};

const { withAuth } = createAuth({
  listKey: "User",
  identityField: "email",
  secretField: "password",
  initFirstItem: {
    fields: ["name", "email", "password"],
    // The first account on a deployment is the tutor who owns the business.
    itemData: { role: { create: { ...TUTOR_ROLE } } },
  },
  passwordResetLink: {
    tokensValidForMins: RESET_TOKEN_MINUTES,
    async sendToken(args) {
      await sendPasswordResetEmail(args);
    },
  },
  sessionData: `
    name
    email
    onboardingStatus
    role {${ROLE_SESSION_FIELDS}
    }
  `,
});

export default withAuth(
  config({
    db: {
      provider: "postgresql",
      url: databaseURL,
    },
    lists: models,
    storage: { tutor_files: fileStorage() },
    ui: {
      isAccessAllowed: ({ session }) => session?.data.role?.canAccessDashboard ?? false,
    },
    // MCP OAuth bearer tokens resolve to the approving user; everything else is unchanged.
    session: withMcpBearerSessions(statelessSessions(sessionConfig)),
    graphql: {
      extendGraphqlSchema,
    },
  })
);
