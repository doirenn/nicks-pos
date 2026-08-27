import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import session from "express-session";
import router from "./routes";
import { logger } from "./lib/logger";
import { requireAuth } from "./middlewares/auth";
import "./session.d";

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET environment variable is required");
}

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return { id: req.id, method: req.method, url: req.url?.split("?")[0] };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
    },
  }),
);
app.use(cors({ credentials: true, origin: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 8 * 60 * 60 * 1000, // 8 hours
    },
  })
);

// Public paths that do not require an authenticated session
type RoutePattern = { method: string; path: string };
const PUBLIC_ROUTES: RoutePattern[] = [
  { method: "ANY", path: "/healthz" },
  { method: "POST", path: "/auth/login" },
  { method: "POST", path: "/auth/logout" },
  { method: "GET",  path: "/users" },      // login screen needs the user list
  { method: "GET",  path: "/auth/me" },    // session probe used on app load
  { method: "POST", path: "/auth/change-pin" }, // pre-login PIN change
];

app.use("/api", (req: Request, res: Response, next: NextFunction) => {
  const isPublic = PUBLIC_ROUTES.some(
    (r) =>
      (r.method === "ANY" || r.method === req.method) && req.path === r.path
  );
  if (isPublic) return next();
  requireAuth(req, res, next);
});

app.use("/api", router);

export default app;
