const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      email: req.user.email,
      name: req.user.name,
      createdAt: req.user.createdAt,
    },
  });
};

const updateMe = async (req, res, next) => {
  try {
    const { name } = req.body;
    if (name !== undefined) req.user.name = name;
    await req.user.save();

    res.status(200).json({
      success: true,
      user: { id: req.user._id, email: req.user.email, name: req.user.name },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMe, updateMe };
