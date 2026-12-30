/**
 * The World needs tables that the live database does not have yet (20261231000000_world.sql and 20261231100000_month_changes.sql).
 * Until then nothing may ask for them, and nothing may lead to the World. Server only.
 */
export const WORLD_READY = process.env.WORLD_READY === "1";
