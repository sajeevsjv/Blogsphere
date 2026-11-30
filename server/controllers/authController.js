const jwt = require('jsonwebtoken');
const users = require('../database/models/users');
const bcrypt = require('bcrypt');
const { success_function, error_function } = require("../utils/response-handler");

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await users.findOne({ email }).select("name password user_type").lean();

        if (!user) {
            const response = error_function({ statusCode: 400, message: "user not found" });
            return res.status(response.statusCode).send(response);
        }

        // async compare so the event loop isn't blocked for other requests
        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
            const response = error_function({ statusCode: 400, message: "Invalid password" });
            return res.status(response.statusCode).send(response);
        }

        const token = jwt.sign({ user_id: user._id }, process.env.PRIVATE_KEY, { expiresIn: "10d" });
        const response = success_function({
            statusCode: 200,
            data: {
                token,
                user_type: user.user_type,
                user_id: user._id,
                user_name: user.name || ""
            },
            message: "Login succesful"
        });
        return res.status(response.statusCode).send(response);
    }
    catch (error) {
        console.log("login error:", error.message);
        const response = error_function({
            statusCode: 400,
            message: error.message ? error.message : "something went wrong"
        });
        return res.status(response.statusCode).send(response);
    }
}
