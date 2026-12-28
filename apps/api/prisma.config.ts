import dotenv from 'dotenv';
dotenv.config({ path: '../../.env' });

export default {
  datasource: {
    url: process.env.DATABASE_URL || 'postgresql://postgres:placeholder@127.0.0.1:5433/riverridge_dev',
  },
};
