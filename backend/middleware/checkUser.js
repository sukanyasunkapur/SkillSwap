
function checkUser(req, res, next) {
    const isLoggedIn = true;

    if (isLoggedIn) {
        console.log("User is authenticated");
        next();
    } else {
        res.status(401).json({
            message: "Please login first"
        });
    }
}

export default checkUser;
