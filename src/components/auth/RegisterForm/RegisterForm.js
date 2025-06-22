'use client'

import axios from 'axios'
import React, { useState } from 'react'
import  { signIn } from "next-auth/react"
const RegisterForm = () => {

 const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
    business_name: "",
    phone1: "",
    phone2: ""
  })
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleOnchange = (e) => {
    setFormData({...formData, [e.target.name] : e.target.value})
  }
  const handleSubmmit = async (e) =>{
    e.preventDefault()
    setLoading(true);
  setError("");
    try{
       const res = await axios.post("/api/register", formData)
       await signIn("credentials", {
        email: formData.email,
        password: formData.password,
        callbackUrl:"/"
       })
    } catch(error) {
      const message = error.response?.data?.message || "Something went wrong";
      setError(message)
      setLoading(false)
    }

  }
   return (
    <div className="min-h-screen bg-neutral-100 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-2xl py-2 px-6 space-y-4">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-primary">Create Your Account</h2>
          <p className="text-gray-600">Please fill in the details below</p>
        </div>
        <form className="grid grid-cols-1 md:grid-cols-2 gap-6" onSubmit={handleSubmmit}>
          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input
              type="text"
              name='name'
              onChange={handleOnchange}
              className="px-4 py-1.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="John Doe"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Email Address</label>
            <input
            name='email'
            onChange={handleOnchange}
              type="email"
              className="px-4 py-1.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="john@example.com"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
            name='password'
            onChange={handleOnchange}
              type="password"
              className="px-4 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="••••••••"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
            <input
             name='confirmPassword'
             onChange={handleOnchange}
              type="password"
              className="px-4 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="••••••••"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Phone Number</label>
            <input
              name='phone'
              onChange={handleOnchange}
              type="tel"
              className="px-4 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="+251912345678"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Business Name</label>
            <input
            name='business_name'
            onChange={handleOnchange}
              type="text"
              className="px-4 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="MevaPlus Ltd."
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Business Phone 1</label>
            <input
            name='phone1'
            onChange={handleOnchange}
              type="tel"
              className="px-4 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="09xxxxxxx"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Business Phone 2</label>
            <input
            name='phone2'
            onChange={handleOnchange}
              type="tel"
              className="px-4 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="09xxxxxxx"
            />
          </div>
          <button
          type="submit"
          className="w-full  cursor-pointer bg-accent text-primary font-semibold py-3 rounded-lg hover:bg-yellow-400 transition mt-4"
        >
          {loading ? "Loading ..." : "Register"}
        </button>
        </form>    
        <p className="text-sm text-center text-gray-500 cursor-pointer">
          Already have an account? <a href="/login" className="text-accent font-medium">Login</a>
        </p>
      </div>
    </div>
  );
}

export default RegisterForm