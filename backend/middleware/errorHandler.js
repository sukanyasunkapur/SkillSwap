
function errorHandler(err, req, res, next) {
    console.error(err.message);

    res.status(500).json({
        message: "Internal Server Error"
    });
}

export default errorHandler;
