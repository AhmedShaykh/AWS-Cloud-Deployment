const { PutCommand, ScanCommand, GetCommand, UpdateCommand, DeleteCommand } = require("@aws-sdk/lib-dynamodb");
const { randomUUID } = require("crypto");
const authenticate = require("./auth");

const TableName = "tasks";

const taskRoutes = (app, docClient) => {

    app.get("/tasks", authenticate, async (req, res) => {

        const { Items } = await docClient.send(new ScanCommand({
            TableName,
            FilterExpression: "userId = :userId",
            ExpressionAttributeValues: {
                ":userId": req.user.sub
            }
        }));

        return res.status(200).json(Items);

    });

    app.get("/tasks/:id", authenticate, async (req, res) => {

        const { Item } = await docClient.send(new GetCommand({
            TableName,
            Key: {
                id: req.params.id
            }
        }));

        if (!Item || Item.userId !== req.user.sub) {

            return res.status(404).json({ error: "Task Not Found!" });

        }

        return res.status(200).json(Item);

    });

    app.post("/tasks", authenticate, async (req, res) => {

        const { task, complete = false } = req.body || {};

        if (typeof task !== "string" || !task.trim()) {

            return res.status(400).json({ error: "Task Is Required!" });

        }

        if (typeof complete !== "boolean") {

            return res.status(400).json({ error: "Complete Must Be True Or False" });

        }

        const Item = {
            id: randomUUID(),
            userId: req.user.sub,
            task: task.trim(),
            complete
        };

        await docClient.send(new PutCommand({ TableName, Item }));

        return res.status(201).json({ message: "Task Created Successfully", task: Item });

    });

    app.put("/tasks/:id", authenticate, async (req, res) => {

        const { task, complete } = req.body || {};

        if (task === undefined && complete === undefined) {

            return res.status(400).json({ error: "Task Or Complete Is Required!" });

        }

        if (task !== undefined && (typeof task !== "string" || !task.trim())) {

            return res.status(400).json({ error: "Task Must Be A Non-Empty String" });

        }

        if (complete !== undefined && typeof complete !== "boolean") {

            return res.status(400).json({ error: "Complete Must Be True Or False" });

        }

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
                UpdateExpression: "SET " + keys.map((k) => `#${k} = :${k}`).join(", "),
                ConditionExpression: "attribute_exists(id) AND userId = :userId",
                ExpressionAttributeNames: Object.fromEntries(keys.map((k) => [`#${k}`, k])),
                ExpressionAttributeValues: {
                    ...Object.fromEntries(keys.map((k) => [`:${k}`, updates[k]])),
                    ":userId": req.user.sub
                },
                ReturnValues: "ALL_NEW"
            }));

            return res.status(200).json({ message: "Task Updated Successfully", task: Attributes });

        } catch (err) {

            if (err.name === "ConditionalCheckFailedException") {

                return res.status(404).json({ error: "Task Not Found!" });

            }

            throw err;

        }

    });

    app.delete("/tasks/:id", authenticate, async (req, res) => {

        try {

            await docClient.send(new DeleteCommand({
                TableName,
                Key: {
                    id: req.params.id
                },
                ConditionExpression: "attribute_exists(id) AND userId = :userId",
                ExpressionAttributeValues: {
                    ":userId": req.user.sub
                }
            }));

            return res.status(200).json({ message: "Task Deleted Successfully!" });

        } catch (err) {

            if (err.name === "ConditionalCheckFailedException") {

                return res.status(404).json({ error: "Task Not Found!" });

            }

            throw err;

        }

    });

};

module.exports = taskRoutes;