'use client';

import { apiURL } from '@utils/api-url';
import { appURL, currentAppPath } from '@utils/app-url';
import { isProtectedPath, protectedRoutes } from '@utils/protected-routes';
import axios, { type AxiosRequestConfig } from 'axios';

export interface ApiResponse<T = unknown> {
  data: T;
  message: string;
}

type ApiRequestOptions = Omit<AxiosRequestConfig, 'data' | 'method' | 'url'>;

const handleError = (error: unknown): never => {
  const currentPath = currentAppPath();

  if (!isProtectedPath(currentPath, protectedRoutes)) throw error;

  //TODO: Refactor to be more compliant with NextJS routing standards
  if (axios.isAxiosError<ApiResponse>(error) && error.response?.status === 401 && !currentPath.includes('login')) {
    const loginUrl = new URL(appURL('/login'));
    loginUrl.searchParams.set('path', currentPath);
    loginUrl.searchParams.set('failMessage', error.response.data.message);
    globalThis.location.href = loginUrl.href;
  }

  throw error;
};

const defaultOptions = {
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
};

const get = <T>(url: string, options?: ApiRequestOptions) =>
  axios.get<T>(apiURL(url), { ...defaultOptions, ...options }).catch(handleError);

const post = <T>(url: string, data: unknown, options?: ApiRequestOptions) => {
  return axios.post<T>(apiURL(url), data, { ...defaultOptions, ...options }).catch(handleError);
};

const remove = <T>(url: string, options?: ApiRequestOptions) => {
  return axios.delete<T>(apiURL(url), { ...defaultOptions, ...options }).catch(handleError);
};

const patch = <T>(url: string, data: unknown, options?: ApiRequestOptions) => {
  return axios.patch<T>(apiURL(url), data, { ...defaultOptions, ...options }).catch(handleError);
};

const put = <T>(url: string, data: unknown, options?: ApiRequestOptions) => {
  return axios.put<T>(apiURL(url), data, { ...defaultOptions, ...options }).catch(handleError);
};

export const apiService = { get, post, put, patch, delete: remove };
