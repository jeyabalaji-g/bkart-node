/**
 * Request Validation Middleware Runner
 */
const validate = (validatorFn) => {
    return (req, res, next) => {
        const errors = validatorFn(req.body);
        if (errors && errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Validation Error",
                errors
            });
        }
        next();
    };
};

module.exports = {
    validate
};
