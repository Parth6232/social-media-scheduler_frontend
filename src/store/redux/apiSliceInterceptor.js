import { fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { appConstants } from '../../constant/appConstants';
import { localStore } from '../localStore';
import { logout, setGlobalLoading } from './slices/authSlice';
import { showToast } from './slices/toastSlice';

const baseQuery = fetchBaseQuery({
  baseUrl: appConstants.apiBaseURL,
  prepareHeaders: (headers) => {
    const token = localStore.getToken();
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

let activeRequests = 0;

const getFriendlyError = (error) => {
  if (!error) return 'Something went wrong. Please try again.';

  const { status, data } = error;
  const isStringMessage = typeof data?.message === 'string' && data.message.trim().length > 0;

  if (status === 'FETCH_ERROR') {
    return "Can't reach the server. Please check your internet connection and try again.";
  }
  if (status === 'TIMEOUT_ERROR') {
    return "The request took too long. Please try again.";
  }
  if (status === 'PARSING_ERROR') {
    return "We got an unexpected response from the server. Please try again.";
  }
  if (status === 401) {
    return "Session expired. Please log in again.";
  }
  if (status === 403) {
    return isStringMessage ? data.message : "You don't have permission to do this.";
  }
  if (status === 404) {
    return isStringMessage ? data.message : "We couldn't find what you were looking for.";
  }
  if (status === 413) {
    return "This file is too large. Please upload a smaller file.";
  }
  if (status === 429) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return isStringMessage ? data.message : "Something went wrong. Please check your input and try again.";
  }
  if (typeof status === 'number' && status >= 500 && status < 600) {
    let msg = isStringMessage ? data.message : "Something went wrong on our side. Please try again.";
    if (data?.requestId) {
      msg += ` (Ref: ${data.requestId})`;
    }
    return msg;
  }

  return isStringMessage ? data.message : "Something went wrong. Please try again.";
};

const baseQueryWithInterceptor = async (args, api, extraOptions) => {
  // silent = background polling: full-page loader (blink) aur error toast nahi dikhana
  const silent = Boolean(extraOptions?.silent);
  if (!silent) {
    activeRequests++;
    if (activeRequests === 1) {
      api.dispatch(setGlobalLoading(true));
    }
  }

  try {
    let result = await baseQuery(args, api, extraOptions);

    if (result.error) {
      const method = typeof args === 'string' ? 'GET' : (args?.method || 'GET').toUpperCase();
      const url = typeof args === 'string' ? args : (args?.url || '');
      const { status, data } = result.error;

      if (import.meta.env.DEV) {
        console.error('[API ERROR]', method, url, status, data, data?.debug);
      }

      if (status === 401) {
        api.dispatch(logout());
        api.dispatch(showToast({ message: 'Session expired. Please log in again.', variant: 'error' }));
      } else if (!silent) {
        const errMsg = getFriendlyError(result.error);
        api.dispatch(showToast({ message: errMsg, variant: 'error' }));
      }
    }

    return result;
  } finally {
    if (!silent) {
      activeRequests = Math.max(0, activeRequests - 1);
      if (activeRequests === 0) {
        api.dispatch(setGlobalLoading(false));
      }
    }
  }
};

export const apiSliceInterceptor = {
  baseQueryWithInterceptor,
};
