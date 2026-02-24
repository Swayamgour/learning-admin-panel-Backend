import mongoose from 'mongoose';

const lessonSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Lesson title is required'],
        trim: true
    },
    description: String,
    module: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Module',
        required: true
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
    contentType: {
        type: String,
        enum: ['video', 'article', 'quiz', 'assignment', 'presentation'],
        required: true
    },
    content: {
        video: {
            url: String,
            publicId: String,
            duration: Number,
            thumbnail: String
        },
        article: {
            body: String,
            readingTime: Number
        },
        presentation: {
            url: String,
            publicId: String,
            slides: Number
        }
    },
    resources: [{
        title: String,
        type: {
            type: String,
            enum: ['pdf', 'zip', 'doc', 'ppt', 'xls', 'image', 'link']
        },
        url: String,
        publicId: String,
        size: Number
    }],
    duration: {
        type: Number, // in minutes
        default: 0
    },
    order: {
        type: Number,
        required: true,
        min: 1
    },
    isPreview: {
        type: Boolean,
        default: false
    },
    isPublished: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

// Ensure unique order per module
lessonSchema.index({ module: 1, order: 1 }, { unique: true });

const Lesson = mongoose.model('Lesson', lessonSchema);
export default Lesson;