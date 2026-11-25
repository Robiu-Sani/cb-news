import "server-only";

import { model, models, type Model, type Schema } from "mongoose";

export function defineModel<T>(name: string, schema: Schema<T>): Model<T> {
  const existing = models[name] as Model<T> | undefined;
  return existing ?? model<T>(name, schema);
}
