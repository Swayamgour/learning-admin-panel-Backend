import mongoose from 'mongoose';

const moduleSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Module title is required'],
        trim: true
    },
    description: {
        type: String,
        maxlength: [500, 'Module description cannot exceed 500 characters']
    },
    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    lessons: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Lesson'
    }],
    order: {
        type: Number,
        required: true,
        min: 1
    },
    duration: {
        type: Number, // in minutes
        default: 0
    },
    isPublished: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

// Ensure unique order per course
moduleSchema.index({ course: 1, order: 1 }, { unique: true });

const Module = mongoose.model('Module', moduleSchema);
export default Module;