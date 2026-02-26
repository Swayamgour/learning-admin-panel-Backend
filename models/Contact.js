import mongoose from "mongoose";

const contactSchema = new mongoose.Schema(
    {
        firstName: {
            type: String,
            required: true,
            trim: true,
        },
        lastName: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            trim: true,
        },
        phone: {
            type: String,
        },
        queryType: {
            type: String,
            required: true,
            enum: [
                "admission",
                "technical",
                "academic",
                "fees",
                "certificate",
                "feedback",
                "other",
            ],
        },
        message: {
            type: String,
            required: true,
        },
    },
    { timestamps: true }
);

const Contact = mongoose.model("Contact", contactSchema);

export default Contact;