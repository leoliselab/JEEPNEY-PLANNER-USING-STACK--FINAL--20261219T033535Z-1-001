import os

from flask import Flask, render_template, request, redirect, url_for, session, flash
from api import api

app = Flask(__name__)
app.secret_key = os.environ.get(
    "JEEPNEY_SECRET_KEY", "local-development-only-change-me")
# connector ng api.py
app.register_blueprint(api)


@app.route("/")
def login():
    return render_template("login.html")


@app.route("/login", methods=["POST"])
def authenticate():
    username = request.form.get("username", "").strip()
    password = request.form.get("password", "")
    role = request.form.get("role", "")

    if not username:
        flash("Please enter your username.", "danger")
        return redirect(url_for("login"))

    if not password:
        flash("Please enter your password.", "danger")
        return redirect(url_for("login"))

    if role not in ["driver", "passenger"]:
        flash("Please select a valid account type.", "danger")
        return redirect(url_for("login"))

    session["username"] = username
    session["role"] = role

    if role == "driver":
        return redirect(url_for("driver"))

    return redirect(url_for("passenger"))


@app.route("/driver")
def driver():
    if session.get("role") != "driver":
        return redirect(url_for("login"))

    return render_template(
        "driver.html",
        username=session["username"]
    )


@app.route("/passenger")
def passenger():
    if session.get("role") != "passenger":
        return redirect(url_for("login"))

    return render_template(
        "passenger.html",
        username=session["username"]
    )


@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))


if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")
