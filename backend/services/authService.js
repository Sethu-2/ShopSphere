
const User = require("../models/User");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

class AuthServiceError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = "AuthServiceError";
    this.statusCode = statusCode;
  }
}

// Register a new customer
const registerUser = async ({ name, email, password }) => {
  if (!name || !email || !password) {
    throw new AuthServiceError(
      "Please provide all required fields",
      400
    );
  }

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new AuthServiceError("User already exists", 409);
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  try {
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    return user;
  } catch (error) {
    // Handle duplicate email if two requests arrive simultaneously
    if (error.code === 11000) {
      throw new AuthServiceError("User already exists", 409);
    }

    throw error;
  }
};

// Authenticate an existing user
const loginUser = async ({ email, password }) => {
  if (!email || !password) {
    throw new AuthServiceError(
      "Please provide email and password",
      400
    );
  }

  const user = await User.findOne({
    email: email.toLowerCase().trim(),
  });

  if (!user) {
    throw new AuthServiceError(
      "Invalid email or password",
      401
    );
  }

  const isPasswordCorrect = await bcrypt.compare(
    password,
    user.password
  );

  if (!isPasswordCorrect) {
    throw new AuthServiceError(
      "Invalid email or password",
      401
    );
  }

  const token = jwt.sign(
    { userId: user._id },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );

  return {
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

module.exports = {
  AuthServiceError,
  registerUser,
  loginUser,
};
