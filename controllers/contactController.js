import Contact from "../models/Contact.js";

// 🔹 POST
export const createContact = async (req, res) => {
  try {
    const { firstName, lastName, email, phone, queryType, message } = req.body;

    if (!firstName || !lastName || !email || !queryType || !message) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be filled",
      });
    }

    const newContact = await Contact.create({
      firstName,
      lastName,
      email,
      phone,
      queryType,
      message,
    });

    res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: newContact,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error",
      error: error.message,
    });
  }
};


// 🔹 GET
export const getContacts = async (req, res) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: contacts.length,
      data: contacts,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error",
      error: error.message,
    });
  }
};