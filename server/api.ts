import express from "express";
import { validDay, type Dataset } from "./data";
import { dashboard } from "./metrics";

export function createApp(data: Dataset) {
  const app = express();
  app.get("/api/services", (_req, res) => {
    res.json(data.meta);
  });
  app.get("/api/usage", (req, res) => {
    const { service, from = data.meta.from, to = data.meta.to } = req.query;
    if (
      Object.keys(req.query).some(
        (k) => !["from", "to", "service"].includes(k),
      ) ||
      !validDay(from) ||
      !validDay(to) ||
      from > to ||
      from < data.meta.from ||
      to > data.meta.to
    ) {
      res
        .status(400)
        .json({
          error:
            "Use an inclusive YYYY-MM-DD range inside the dataset and supported filters.",
        });
      return;
    }
    if (
      service !== undefined &&
      (typeof service !== "string" || !data.meta.services.includes(service))
    ) {
      res.status(400).json({ error: "Select a known service." });
      return;
    }
    res.json(dashboard(data, from, to, service));
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Unknown API endpoint." });
  });
  return app;
}
