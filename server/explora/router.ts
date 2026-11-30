import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  completeActivity,
  findProfile,
  listActivities,
  saveProfile,
} from "./data";

const avatarOptions = ["explorer1", "explorer2", "explorer3"] as const;
const routePoint = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

function reportError(error: unknown): never {
  if (error instanceof TRPCError) throw error;
  throw new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: error instanceof Error ? error.message : "No se pudo completar la operación.",
  });
}

export const exploraRouter = router({
  profile: protectedProcedure.query(async ({ ctx }) => {
    try {
      return await findProfile(ctx.user.id);
    } catch (error) {
      return reportError(error);
    }
  }),
  saveProfile: protectedProcedure
    .input(
      z.object({
        displayName: z.string().trim().min(2).max(40),
        avatarKey: z.enum(avatarOptions),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        return await saveProfile(ctx.user.id, input);
      } catch (error) {
        return reportError(error);
      }
    }),
  activities: protectedProcedure.query(async ({ ctx }) => {
    try {
      return await listActivities(ctx.user.id);
    } catch (error) {
      return reportError(error);
    }
  }),
  completeActivity: protectedProcedure
    .input(
      z.object({
        activityType: z.enum(["mission", "walking", "running"]),
        title: z.string().trim().min(2).max(160),
        durationSeconds: z.number().int().min(1).max(86_400),
        route: z.array(routePoint).max(4_000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        return await completeActivity(ctx.user.id, input);
      } catch (error) {
        if (error instanceof Error && (error.message.includes("Completa al menos") || error.message.includes("puntos GPS"))) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
        }
        return reportError(error);
      }
    }),
});
