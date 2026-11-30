import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";

export type RouterOutputs = inferRouterOutputs<AppRouter>;
export type ExploraProfile = NonNullable<RouterOutputs["explora"]["profile"]>;
export type ExploraActivity = RouterOutputs["explora"]["activities"][number];
