const errorHandler = (error, req, res, next) => {
  console.error(error);

  if (error.name === "ValidationError") {
    const details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));

    return res.status(400).json({
      success: false,
      message: "Validation failed",
      details,
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${Object.keys(error.keyPattern).join(
        ", ",
      )}`,
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid resource ID",
    });
  }

  const statusCode = error.statusCode || 500;

  res.status(statusCode).json({
    success: false,

    message: statusCode === 500 ? "Internal server error" : error.message,

    ...(error.details ? { details: error.details } : {}),
  });
};

module.exports = errorHandler;
