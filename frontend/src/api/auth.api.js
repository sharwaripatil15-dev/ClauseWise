import axiosInstance from "./axiosInstance";

export const getMe = async () => {
  const res = await axiosInstance.get("/auth/me");
  return res.data.user;
};

export const updateProfile = async (payload) => {
  const body = typeof payload === "string" ? { name: payload } : payload;
  const res = await axiosInstance.patch("/auth/me", body);
  return res.data.user;
};

export const getSystemHealth = async () => {
  const res = await axiosInstance.get("/health");
  return res.data;
};
