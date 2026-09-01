const ApiError = require("../utils/ApiError");

const validateBody = (requiredFields = []) => {
  return (req, res, next) => {
    const missingFields = requiredFields.filter((field) => {
      return (
        req.body[field] === undefined ||
        req.body[field] === null ||
        req.body[field] === ""
      );
    });

    if (missingFields.length > 0) {
      return next(
        new ApiError(400, "Missing required fields", {
          fields: missingFields,
        }),
      );
    }

    next();
  };
};

module.exports = {
  validateBody,
};
