import { readFileSync } from "node:fs";
import express from "express";
import { prepare } from "./data";
import { createApp } from "./api";

const data = prepare(
  JSON.parse(readFileSync("data/service-usage.json", "utf8")),
);
const app = createApp(data);
app.use(express.static("dist"));
const port = Number(process.env.PORT ?? 3000);
app.listen(port, "127.0.0.1", () =>
  console.log("ServicePulse at http://127.0.0.1:" + port),
);
