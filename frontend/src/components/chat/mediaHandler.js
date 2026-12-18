
export const prepareMediaMessage = (conversationId, text, file) => {
  const formData = new FormData();

  formData.append("conversationId", conversationId);

  if (text.trim()) {
    formData.append("text", text.trim());
  }

  if (file) {
    if (file.type.startsWith("image/")) {
      formData.append("image", file);
    } else if (file.type.startsWith("audio/")) {
      formData.append("audio", file);
    } else {
      formData.append("file", file);
      formData.append("fileName", file.name);
    }
  }

  return formData;
};
