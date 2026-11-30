import React from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import {ToastContainer } from "react-toastify";
import Home from "./pages/Home";
import AddBlog from "./pages/AddBlog";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Blogs from "./pages/Blogs";
import BlogView from "./pages/BlogView";

function Routing(){
    return(
        <>
        <ToastContainer limit={3} autoClose={2500} newestOnTop pauseOnFocusLoss={false} />
        <Router>
            <Navbar />
            <Routes>
            <Route path={"/"} element={<Home />} />
            <Route path={"/addblog"} element={<AddBlog />} />
            <Route path={"/blogs"} element={<Blogs />} />
            <Route path={"/blogs/:blogId"} element={<BlogView />} />
            <Route path={"/signup"} element={<Signup />} />
            <Route path={"/login"} element={<Login />} />
            </Routes>
        </Router>
        </>
    )
}
export default Routing;