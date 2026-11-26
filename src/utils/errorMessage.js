export const getErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  if (typeof err?.data?.message === 'string' && err.data.message.trim().length > 0) {
    return err.data.message;
  }
  return fallback;
};
