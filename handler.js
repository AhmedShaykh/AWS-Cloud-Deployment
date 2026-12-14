const serverless = require("serverless-http");
const express = require("express");

const app = express();

app.get("/", (req, res) => {

  return res.status(200).json({ message: "Hello AWS Serverless API!" });

});

app.get("/hello", (req, res) => {

  return res.status(200).json({ message: "Hello AWS Serverless Lambda Function!" });

});

app.use((req, res) => {

  return res.status(404).json({ error: "Not Found" });

});

exports.handler = serverless(app);