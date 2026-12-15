const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");
const serverless = require("serverless-http");
const express = require("express");

require("dotenv").config();

const userRoutes = require("./users");

const taskRoutes = require("./tasks");

const app = express();

const docClient = DynamoDBDocumentClient.from(new DynamoDBClient());

app.use(express.json());

app.get("/", (req, res) => {

  return res.status(200).json({ message: "AWS Express Lambda Serverless With DynamoDB API + CloudWatch!" });

});

userRoutes(app, docClient);

taskRoutes(app, docClient);

app.use((req, res) => {

  return res.status(404).json({ error: "Not Found" });

});

app.use((err, req, res, next) => {

  console.error(err);

  return res.status(500).json({ error: "Internal Server Error" });

});

exports.handler = serverless(app);