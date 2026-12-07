const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      email: req.user.email,
      name: req.user.name,
      persona: req.user.persona || "",
      createdAt: req.user.createdAt,
    },
  });
};

const updateMe = async (req, res, next) => {
  try {
    const { name, persona } = req.body;
    if (name !== undefined) req.user.name = name;
    if (persona !== undefined) req.user.persona = persona;
    await req.user.save();

    res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        email: req.user.email,
        name: req.user.name,
        persona: req.user.persona || "",
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMe, updateMe };
