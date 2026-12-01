const mongoose = require('mongoose');

function cleanJSON(doc, ret) {
  if (ret._id) {
    ret.id = ret._id.toString();
    delete ret._id;
  }
  delete ret.__v;
  return ret;
}

const messageSchema = new mongoose.Schema(
  {
    room: { type: String, required: true, index: true },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    userId: { type: String, required: true },
    userEmail: { type: String, default: '' },
  },
  { timestamps: true }
);

messageSchema.index({ room: 1, createdAt: -1 });
messageSchema.set('toJSON', { transform: cleanJSON });

module.exports = mongoose.model('Message', messageSchema);
