const { PutCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");
const { randomUUID } = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const TableName = "users";

const userRoutes = (app, docClient) => {

    app.post("/register", async (req, res) => {

        const { fullname, email, password } = req.body || {};

        if (
            typeof fullname !== "string" || !fullname.trim() ||
            typeof email !== "string" || !email.trim() ||
            typeof password !== "string" || password.length < 8
        ) {

            return res.status(400).json({
                error: "Fullname, Email & Password (Minimum 8 Characters) Are Required!"
            });

        }

        const passwordHash = await bcrypt.hash(password, 12);

        const Item = {
            id: randomUUID(),
            fullname: fullname.trim(),
            email: email.trim().toLowerCase(),
            password: passwordHash
        };

        try {

            await docClient.send(new PutCommand({
                TableName,
                Item,
                ConditionExpression: "attribute_not_exists(email)"
            }));

            const { password: _, ...user } = Item;

            return res.status(201).json({ message: "User Registered Successfully", user });

        } catch (err) {

            if (err.name === "ConditionalCheckFailedException") {

                return res.status(409).json({ error: "Email Already Registered!" });

            }

            throw err;

        }

    });

    app.post("/login", async (req, res) => {

        const { email, password } = req.body || {};

        if (
            typeof email !== "string" || !email.trim() ||
            typeof password !== "string" || !password
        ) {

            return res.status(400).json({ error: "Email & Password Are Required!" });

        }

        const { Item } = await docClient.send(new GetCommand({
            TableName,
            Key: {
                email: email.trim().toLowerCase()
            }
        }));

        if (!Item || !(await bcrypt.compare(password, Item.password))) {

            return res.status(401).json({ error: "Invalid Email Or Password!" });

        }

        const token = jwt.sign(
            {
                sub: Item.id,
                email: Item.email
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            message: "Login Successful",
            token,
            user: {
                id: Item.id,
                fullname: Item.fullname,
                email: Item.email
            }
        });

    });

};

module.exports = userRoutes;