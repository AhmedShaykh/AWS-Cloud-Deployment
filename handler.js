const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const serverless = require("serverless-http");
const { randomUUID } = require("crypto");
const {
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand
} = require("@aws-sdk/lib-dynamodb");
const express = require("express");

const app = express();

const docClient = DynamoDBDocumentClient.from(new DynamoDBClient());

const TableName = "tasks";

app.use(express.json());

app.get("/", (req, res) => {

  return res.status(200).json({ message: "AWS Lambda Serverless With DynamoDB API!" });

});

app.get("/tasks", async (req, res) => {

  const { Items } = await docClient.send(new ScanCommand({ TableName }));

  return res.status(200).json(Items);

});

app.get("/tasks/:id", async (req, res) => {

  const { Item } = await docClient.send(new GetCommand({ TableName, Key: { id: req.params.id } }));

  if (!Item) return res.status(404).json({ error: "Task Not Found" });

  return res.status(200).json(Item);

});

app.post("/tasks", async (req, res) => {

  const { task, complete = false } = req.body || {};

  if (typeof task !== "string" || !task.trim()) return res.status(400).json({ error: "Task is required" });

  if (typeof complete !== "boolean") return res.status(400).json({ error: "Complete must be true or false" });

  const Item = { id: randomUUID(), task: task.trim(), complete };

  await docClient.send(new PutCommand({ TableName, Item }));

  return res.status(201).json({ message: "Task Created Successfully", task: Item });

});

app.put("/tasks/:id", async (req, res) => {

  const { task, complete } = req.body || {};

  if (task === undefined && complete === undefined) return res.status(400).json({ error: "Task Or Complete Is Required" });

  if (task !== undefined && (typeof task !== "string" || !task.trim())) return res.status(400).json({ error: "Task Must Be A Non-Empty String" });

  if (complete !== undefined && typeof complete !== "boolean") return res.status(400).json({ error: "Complete Must Be True Or False" });

  const updates = {};

  if (task !== undefined) updates.task = task.trim();

  if (complete !== undefined) updates.complete = complete;

  const keys = Object.keys(updates);

  try {

    const { Attributes } = await docClient.send(new UpdateCommand({
      TableName,
      Key: {
        id: req.params.id
      },
      UpdateExpression: "set " + keys.map((k) => `#${k} = :${k}`).join(", "),
      ConditionExpression: "attribute_exists(id)",
      ExpressionAttributeNames: Object.fromEntries(keys.map((k) => [`#${k}`, k])),
      ExpressionAttributeValues: Object.fromEntries(keys.map((k) => [`:${k}`, updates[k]])),
      ReturnValues: "ALL_NEW"
    }));

    return res.status(200).json({ message: "Task Updated Successfully", task: Attributes });

  } catch (err) {

    if (err.name === "ConditionalCheckFailedException") return res.status(404).json({ error: "Task Not Found" });

    throw err;

  }

});

app.delete("/tasks/:id", async (req, res) => {

  await docClient.send(new DeleteCommand({
    TableName,
    Key: {
      id: req.params.id
    }
  }));

  return res.status(200).json({ message: "Task Deleted Successfully" });

});

app.use((req, res) => {

  return res.status(404).json({ error: "Not Found" });

});

exports.handler = serverless(app);