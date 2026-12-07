import axiosInstance from "./axiosInstance";

export const getMe = async () => {
  const res = await axiosInstance.get("/auth/me");
  return res.data.user;
};

export const updateProfile = async (name) => {
  const res = await axiosInstance.patch("/auth/me", { name });
  return res.data.user;
};
